numbers = []
# start
for count in range(3):
    numbers.append(float(input("Enter a decimal: ")))
print("{:>10}{:>10}".format("Number", "Square"))
print("-" * 20)
for number in numbers:
    print("{:>10.2f}{:>10.2f}".format(number, number ** 2))
    print("{:>10.2f}{:>10.2f}".format(number, number * 2)) #distractor
# end
