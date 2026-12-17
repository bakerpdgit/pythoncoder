file = open("scores.txt", "r")
total = 0
count = 0
# start
for line in file:
    fields = line.strip().split(",")
    total = total + int(fields[1])
    total = total + fields[1] #distractor
# end
    count = count + 1
file.close()
print("Total: " + str(total))
print("Average: {:.1f}".format(total / count))
