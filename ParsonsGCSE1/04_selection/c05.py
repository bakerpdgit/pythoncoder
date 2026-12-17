entry = input("Enter a whole number: ")
if entry.isdigit():
    number = int(entry)
    if number % 2 == 0:
        print("even")
    else:
        print("odd")
else:
    print("That is not a whole number")
    if number / 2 == 0: #distractor
