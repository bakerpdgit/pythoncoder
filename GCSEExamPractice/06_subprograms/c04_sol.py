# GLOBAL VARIABLES

contents1 = []
contents2 = []
mixedContents = []

# SUBPROGRAMS

def interleave(pList1, pList2):
    # local variables
    result = []

    # the lists must be the same length
    if len(pList1) != len(pList2):
        print("ERROR WITH LIST LENGTHS")
    else:
        # one item from each list in turn
        for index in range(len(pList1)):
            result.append(pList1[index])
            result.append(pList2[index])

    return result

# MAIN PROGRAM

# inputs
contents1 = input("Enter some comma separated values: ").split(",")
contents2 = input("Enter some more comma separated values: ").split(",")

mixedContents = interleave(contents1, contents2)

# output the final interleaved list
print(mixedContents)
